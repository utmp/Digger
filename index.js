/* 

                                                                     
88888888ba,    88                                                    
88      `"8b   ""                                                    
88        `8b                                                        
88         88  88   ,adPPYb,d8   ,adPPYb,d8   ,adPPYba,  8b,dPPYba,  
88         88  88  a8"    `Y88  a8"    `Y88  a8P_____88  88P'   "Y8  
88         8P  88  8b       88  8b       88  8PP"""""""  88          
88      .a8P   88  "8a,   ,d88  "8a,   ,d88  "8b,   ,aa  88          
88888888Y"'    88   `"YbbdP"Y8   `"YbbdP"Y8   `"Ybbd8"'  88          
                    aa,    ,88   aa,    ,88                          
                     "Y8bbdP"     "Y8bbdP"                           

    Digger: a tiny in-memory graph database  

*/



let Digger = {} 
Digger.G = {}

Digger.graph = function(V,E){
    let graph = Object.create(Digger.G);
    graph.edges = []
    graph.vertices = []
    graph.vertexIndex = {}
    graph.autoId = 1    // auto-incrementing id

    // add vertices and edges if their type is array
    if(Array.isArray(V),graph.addVertices(V))
    if(Array.isArray(E), graph.addEdges(E))
    return graph
}

Digger.G.v = function(){
    let query = Digger.query(this)
    query.add('vertex',[].slice.call(arguments))
    return query
}

Digger.G.addVertex = function(vertex){
    // check autoId doesn't overwrite
    if(vertex._id >= this.autoId)
        this.autoId = vertex._id + 1
    if(!vertex._id)
        vertex._id = this.autoId++
    else if(this.findByVertexId(vertex._id))
        return Digger.error('A vertex with id ' + vertex._id + 'already exists')

    this.vertices.push(vertex)
    this.vertexIndex[vertex._id] = vertex
    vertex._out = [];  vertex._in = []
    return vertex._id
}

Digger.G.addEdge = function(edge){
    edge._in = this.findByVertexId(edge._in)
    edge._out = this.findByVertexId(edge._out)

    if(!(edge._in && edge._out))
        return Digger.error("That edge's " + (edge._in ? 'out': 'in') + "vertext wasn't found")
    edge._out._out.push(edge)
    edge._in._in.push(edge)
    this.edges.push(edge)
}

Digger.G.addVertices = function(vertices) { vertices.forEach(this.addVertex.bind(this))}
Digger.G.addEdges = function(edges){ edges.forEach(this.addEdge.bind(this))}
